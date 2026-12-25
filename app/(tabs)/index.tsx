import { Text, View } from "react-native";
import {SafeAreaView } from 'react-native-safe-area-context';



export default function Index() {

  return (
      <SafeAreaView className={"flex-1 p-5 bg-background h-full "}>
      <View
        className={"gap-5 p-4 text-primary"}
      >
          <Text className={"font-sans-bold"}>Welcome to:</Text>
        <Text className={'text-accent-text font-sans-extrabold'}>
            AFT LandTracker</Text>


      </View>
      </SafeAreaView>
  );
}
